import type { Clock } from '../lib/clock';
import { cellDueAt, filledCount, type Countdown } from '../lib/countdown';
import type { LightSteps } from '../lib/scene';
import { frameFor, type Frame, type FrameOptions } from '../lib/view';

export interface SparkRendererOptions {
  canvas: HTMLCanvasElement;
  steps: LightSteps;
  countdown: Countdown;
  clock: Clock;
  source: { x: number; y: number };
  frame: FrameOptions;
  flareMs: number;
  sourceGlow: boolean;
  reducedMotion: boolean;
}

const BACKGROUND = '#111111';

/** Longest single timer; recomputed after, since timers drift and background tabs are throttled. */
const MAX_TIMER_MS = 30_000;

/** Frame interval for the source flicker when no flare is running (about 12 fps). */
const GLOW_FRAME_MS = 80;

/** Step brightness is rounded to this many levels, so steps can be drawn in a few batches. */
const AMOUNT_LEVELS = 64;

interface Flare {
  index: number;
  t0: number;
}

/**
 * Draws the pixel art as far as the countdown has lit it, and lights the next step when
 * it is due. Lit steps are painted once, additively, onto an offscreen layer; each frame
 * only copies that layer and adds the source glow and any flaring pixel. Runs outside React.
 */
export class SparkRenderer {
  private readonly opts: SparkRendererOptions;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly layer = document.createElement('canvas');
  private readonly layerCtx: CanvasRenderingContext2D;
  private frame: Frame = { cell: 1, x: 0, y: 0 };
  private width = 0;
  private height = 0;
  private dpr = 1;
  private lit = 0;
  private reducedMotion: boolean;
  private flares: Flare[] = [];
  private timer: number | undefined;
  private frameTimer: number | undefined;
  private raf: number | undefined;

  constructor(opts: SparkRendererOptions) {
    this.opts = opts;
    const ctx = opts.canvas.getContext('2d', { alpha: false });
    const layerCtx = this.layer.getContext('2d');
    if (!ctx || !layerCtx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    this.layerCtx = layerCtx;
    this.reducedMotion = opts.reducedMotion;
    document.addEventListener('visibilitychange', this.resync);
    this.resize(opts.canvas.clientWidth, opts.canvas.clientHeight, true);
  }

  /** Fit the art to a new viewport size and repaint every lit step. */
  resize(width: number, height: number, first = false): void {
    const dpr = window.devicePixelRatio || 1;
    if (!first && width === this.width && height === this.height && dpr === this.dpr) return;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    const pw = Math.max(1, Math.round(width * dpr));
    const ph = Math.max(1, Math.round(height * dpr));
    this.opts.canvas.width = pw;
    this.opts.canvas.height = ph;
    this.layer.width = pw;
    this.layer.height = ph;
    this.frame = frameFor({ width, height }, dpr, this.opts.steps, this.opts.frame);
    this.lit = 0;
    this.resync();
  }

  setReducedMotion(value: boolean): void {
    if (value === this.reducedMotion) return;
    this.reducedMotion = value;
    this.resync();
  }

  destroy(): void {
    this.stopTimers();
    document.removeEventListener('visibilitychange', this.resync);
  }

  /** Jump to the state the clock says, drop any flare, and schedule the next step. */
  private resync = (): void => {
    this.stopTimers();
    this.flares = [];
    const target = this.countNow();
    if (target < this.lit) {
      // The clock went backwards (a preview URL, or the device clock was changed): start over.
      this.layerCtx.globalCompositeOperation = 'source-over';
      this.layerCtx.clearRect(0, 0, this.layer.width, this.layer.height);
      this.lit = 0;
    }
    this.paint(this.lit, target);
    this.lit = target;
    this.compose(performance.now());
    this.schedule();
    this.loop();
  };

  private stopTimers(): void {
    window.clearTimeout(this.timer);
    window.clearTimeout(this.frameTimer);
    if (this.raf !== undefined) cancelAnimationFrame(this.raf);
    this.timer = undefined;
    this.frameTimer = undefined;
    this.raf = undefined;
  }

  private countNow(): number {
    return filledCount(this.opts.clock.now(), this.opts.steps.count, this.opts.countdown);
  }

  private schedule(): void {
    window.clearTimeout(this.timer);
    if (this.lit >= this.opts.steps.count) return;
    const due = cellDueAt(this.lit + 1, this.opts.steps.count, this.opts.countdown);
    const delay = Math.min(MAX_TIMER_MS, Math.max(1, this.opts.clock.realDelayUntil(due)));
    this.timer = window.setTimeout(this.tick, delay);
  }

  private tick = (): void => {
    this.timer = undefined;
    const target = this.countNow();
    if (target <= this.lit) {
      this.schedule();
      return;
    }
    const animate = !this.reducedMotion && !document.hidden;
    // A few steps due at once get a flare each; a big backlog (tab asleep, sped-up clock) just appears.
    if (animate && target - this.lit <= 3) {
      for (let i = this.lit; i < target; i++) this.flares.push({ index: i, t0: performance.now() });
    }
    this.paint(this.lit, target);
    this.lit = target;
    this.compose(performance.now());
    this.schedule();
    this.loop();
  };

  /** Keep animating while a flare runs (every frame) or the source flickers (about 12 fps). */
  private loop(): void {
    if (document.hidden || this.raf !== undefined || this.frameTimer !== undefined) return;
    if (this.flares.length > 0) {
      this.raf = requestAnimationFrame(this.animate);
    } else if (this.opts.sourceGlow && !this.reducedMotion && this.lit < this.opts.steps.count) {
      this.frameTimer = window.setTimeout(() => {
        this.frameTimer = undefined;
        this.animate(performance.now());
      }, GLOW_FRAME_MS);
    }
  }

  private animate = (now: number): void => {
    this.raf = undefined;
    this.flares = this.flares.filter((f) => now - f.t0 < this.opts.flareMs);
    this.compose(now);
    this.loop();
  };

  /** Add steps [from, to) to the layer: white squares at each step's opacity, added on top. */
  private paint(from: number, to: number): void {
    if (to <= from) return;
    const { steps } = this.opts;
    const { cell, x: fx, y: fy } = this.frame;
    const ctx = this.layerCtx;
    ctx.globalCompositeOperation = 'lighter';

    // Total each pixel's steps first: squares of the same pixel in one path would be filled
    // once (their union), not added up.
    const totals = new Map<number, number>();
    for (let i = from; i < to; i++) {
      const p = steps.pixel[i];
      totals.set(p, (totals.get(p) ?? 0) + steps.amount[i]);
    }
    const batches = new Map<number, number[]>();
    for (const [p, amount] of totals) {
      const level = Math.max(1, Math.round(amount * AMOUNT_LEVELS));
      let list = batches.get(level);
      if (!list) batches.set(level, (list = []));
      list.push(p);
    }
    for (const [level, pixels] of batches) {
      ctx.fillStyle = `rgba(255, 255, 255, ${level / AMOUNT_LEVELS})`;
      ctx.beginPath();
      for (const p of pixels) {
        ctx.rect(
          fx + (p % steps.width) * cell,
          fy + Math.floor(p / steps.width) * cell,
          cell,
          cell,
        );
      }
      ctx.fill();
    }
  }

  /** Screen frame: background, lit art, source glow, flaring pixels. */
  private compose(now: number): void {
    const ctx = this.ctx;
    const { cell, x: fx, y: fy } = this.frame;
    const d = this.dpr;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, this.opts.canvas.width, this.opts.canvas.height);
    ctx.drawImage(this.layer, 0, 0);
    ctx.globalCompositeOperation = 'lighter';

    if (this.opts.sourceGlow) {
      const flicker = this.reducedMotion ? 0.5 : 0.35 + 0.65 * Math.random();
      const sx = fx + this.opts.source.x * cell;
      const sy = fy + this.opts.source.y * cell;
      const r = 14 * cell * (0.85 + 0.3 * flicker);
      this.glow(sx, sy, r, 0.06 + 0.1 * flicker);
    }

    const { width } = this.opts.steps;
    for (const flare of this.flares) {
      const e = Math.min(1, (now - flare.t0) / this.opts.flareMs);
      const fade = (1 - e) ** 2;
      const p = this.opts.steps.pixel[flare.index];
      const x = fx + ((p % width) + 0.5) * cell;
      const y = fy + (Math.floor(p / width) + 0.5) * cell;
      this.glow(x, y, (5 + 9 * (1 - e)) * d, 0.8 * fade);
      ctx.fillStyle = `rgba(255, 255, 255, ${fade})`;
      ctx.fillRect(x - cell / 2, y - cell / 2, cell, cell);
    }
  }

  private glow(x: number, y: number, r: number, alpha: number): void {
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    this.ctx.fillStyle = g;
    this.ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
