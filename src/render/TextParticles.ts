import { mulberry32 } from '../lib/prng';
import { dotsFromAlpha } from '../lib/textDots';
import { cursorPush, type Cursor, type Pointer } from './cursor';
import { fillDot } from './dot';

export interface TextMotion {
  dot: number;
  spring: number;
  damping: number;
  drift: number;
  looseShare: number;
  looseDrift: number;
}

interface TextParticle {
  /** Resting spot, CSS px. */
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  /** How strongly the cursor moves this dot, so letters break into dust, not blobs. */
  push: number;
  /** How far this dot wanders around its spot, CSS px. */
  drift: number;
  phase: number;
  /** performance.now() at which the dot starts to appear. */
  showAt: number;
}

/** Text is drawn this many times larger than on screen before it is sampled. */
const SAMPLE_SCALE = 8;

/** Room around each run of text when sampling, for parts of letters outside their box, CSS px. */
const SAMPLE_PAD = 3;

/** Intro: lines gather in turn; each dot starts within SCATTER px of its spot and fades in. */
const LINE_DELAY_MS = 200;
const LINE_STAGGER_MS = 180;
const DOT_STAGGER_MS = 350;
const FADE_MS = 600;
const SCATTER = 36;

/** A run of characters on one visual line, and where it sits in the viewport. */
export interface Run {
  text: string;
  rect: DOMRect;
}

/** Split an element's text where the browser wrapped it. */
export function visualRuns(element: HTMLElement): Run[] {
  const node = element.firstChild;
  if (!(node instanceof Text)) return [];
  const range = document.createRange();
  const runs: Run[] = [];
  let start = 0;
  let top: number | undefined;
  const push = (end: number) => {
    range.setStart(node, start);
    range.setEnd(node, end);
    runs.push({ text: node.data.slice(start, end).trimEnd(), rect: range.getBoundingClientRect() });
  };
  for (let i = 0; i < node.length; i++) {
    if (/\s/.test(node.data[i])) continue;
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const charTop = range.getBoundingClientRect().top;
    if (top !== undefined && Math.abs(charTop - top) > 2) {
      push(i);
      start = i;
    }
    top = charTop;
  }
  if (top !== undefined) push(node.length);
  return runs;
}

/**
 * The message as dots, each on a spring at its place in a letter. Part of the particle field:
 * ParticleRenderer owns the canvas, the loop and the cursor, and calls in here.
 */
export class TextParticles {
  /** The real text, one element per line. It sets the font and position of the dots. */
  private readonly lines: HTMLElement[];
  private readonly motion: TextMotion;
  private readonly seed: number;
  private readonly introStart = performance.now();
  private particles: TextParticle[] = [];

  constructor(lines: HTMLElement[], motion: TextMotion, seed: number) {
    this.lines = lines;
    this.motion = motion;
    this.seed = seed;
  }

  /** Read the text's current place on screen and put every dot at rest there. */
  layout(origin: { left: number; top: number }): void {
    const { motion } = this;
    const rand = mulberry32(this.seed);
    const sampler = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!sampler) return;

    this.particles = [];
    this.lines.forEach((line, lineIndex) => {
      const style = getComputedStyle(line);
      const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      for (const { text, rect } of visualRuns(line)) {
        const w = Math.ceil((rect.width + SAMPLE_PAD * 2) * SAMPLE_SCALE);
        const h = Math.ceil((rect.height + SAMPLE_PAD * 2) * SAMPLE_SCALE);
        sampler.canvas.width = w;
        sampler.canvas.height = h;
        sampler.scale(SAMPLE_SCALE, SAMPLE_SCALE);
        sampler.font = font;
        // The run's box starts at the font's ascent, so this lands on the browser's baseline.
        const ascent = sampler.measureText(text).fontBoundingBoxAscent;
        sampler.fillText(text, SAMPLE_PAD, SAMPLE_PAD + ascent);

        const { data } = sampler.getImageData(0, 0, w, h);
        const alpha = new Uint8Array(w * h);
        for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];

        for (const dot of dotsFromAlpha(alpha, w, h, Math.round(motion.dot * SAMPLE_SCALE))) {
          const hx = rect.left - origin.left - SAMPLE_PAD + dot.x / SAMPLE_SCALE;
          const hy = rect.top - origin.top - SAMPLE_PAD + dot.y / SAMPLE_SCALE;
          const add = (drift: number) =>
            this.particles.push({
              hx,
              hy,
              x: hx,
              y: hy,
              vx: 0,
              vy: 0,
              // Fuller cells get bigger dots, which overlap a little, so strokes read as solid.
              size: motion.dot * (0.95 + 0.45 * Math.sqrt(dot.ink)) * (0.85 + rand() * 0.3),
              alpha: Math.min(1, 0.25 + dot.ink) * (0.8 + rand() * 0.2),
              push: 0.45 + rand() * 1.1,
              drift,
              phase: rand() * Math.PI * 2,
              showAt:
                this.introStart +
                LINE_DELAY_MS +
                lineIndex * LINE_STAGGER_MS +
                rand() * DOT_STAGGER_MS,
            });
          add(motion.drift);
          // Loose dots are extra, so the letters themselves stay whole.
          if (rand() < motion.looseShare) add(motion.looseDrift * (0.4 + rand() * 0.6));
        }
      }
    });
  }

  /** Start the intro: every dot a short way from its letter. */
  scatter(): void {
    for (const p of this.particles) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.random() * SCATTER;
      p.x = p.hx + Math.cos(angle) * distance;
      p.y = p.hy + Math.sin(angle) * distance;
    }
  }

  /** Every dot in its place, still. */
  rest(): void {
    for (const p of this.particles) {
      p.x = p.hx;
      p.y = p.hy;
      p.vx = 0;
      p.vy = 0;
    }
  }

  step(now: number, dt: number, pointer: Pointer, cursor: Cursor): void {
    const { spring, damping } = this.motion;
    const t = now / 1000;
    for (const p of this.particles) {
      if (now < p.showAt) continue;
      const hx = p.hx + p.drift * Math.sin(t * 1.3 + p.phase);
      const hy = p.hy + p.drift * Math.cos(t * 1.1 + p.phase * 1.7);
      const f = spring * p.push * cursorPush(p.x, p.y, pointer, cursor);
      const ax = (hx - p.x) * spring - p.vx * damping + (p.x - pointer.x) * f;
      const ay = (hy - p.y) * spring - p.vy * damping + (p.y - pointer.y) * f;
      p.vx += ax * dt;
      p.vy += ay * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  /** Draw the dots in the context's current colour. `still` skips the intro's fade. */
  draw(ctx: CanvasRenderingContext2D, dpr: number, now: number, still: boolean): void {
    for (const p of this.particles) {
      const shown = still ? 1 : Math.min(1, (now - p.showAt) / FADE_MS);
      if (shown <= 0) continue;
      ctx.globalAlpha = p.alpha * shown;
      fillDot(ctx, p.x * dpr, p.y * dpr, p.size * dpr);
    }
    ctx.globalAlpha = 1;
  }
}
