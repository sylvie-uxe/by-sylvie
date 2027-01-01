import type { Clock } from '../lib/clock';
import { cellDueAt, filledCount, type Countdown } from '../lib/countdown';
import { GLOW, LEVELS, SPARK, type SparkSet } from '../lib/scene';
import { coverView, type View } from '../lib/view';

export interface SparkRendererOptions {
  canvas: HTMLCanvasElement;
  sparks: SparkSet;
  countdown: Countdown;
  clock: Clock;
  scene: { width: number; height: number };
  arc: { x: number; y: number };
  focus: { x: number; y: number };
  flareMs: number;
  arcGlow: boolean;
  reducedMotion: boolean;
}

/** Flying sparks: hot white to amber, brightest bucket last. */
const SPARK_COLORS = [
  'rgba(255, 190, 120, 0.22)',
  'rgba(255, 212, 150, 0.36)',
  'rgba(255, 232, 190, 0.52)',
  'rgba(255, 246, 225, 0.78)',
];

/** Light on the welder and the table: fire red, so it glows orange where it piles up. */
const GLOW_COLORS = [
  'rgba(232, 54, 43, 0.28)',
  'rgba(240, 70, 50, 0.42)',
  'rgba(250, 90, 60, 0.6)',
  'rgba(255, 120, 80, 0.8)',
];

const BACKGROUND = '#111111';

/** Longest single timer; recomputed after, since timers drift and background tabs are throttled. */
const MAX_TIMER_MS = 30_000;

/** Frame interval for the arc flicker when no flare is running (about 12 fps). */
const GLOW_FRAME_MS = 80;

interface Flare {
  index: number;
  t0: number;
}

/**
 * Draws the lit sparks and lights a new one each time the countdown says so.
 * Lit sparks are painted once onto an offscreen layer; each frame only copies that
 * layer and adds the arc glow and any flaring spark. Runs outside React.
 */
export class SparkRenderer {
  private readonly opts: SparkRendererOptions;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly layer = document.createElement('canvas');
  private readonly layerCtx: CanvasRenderingContext2D;
  private view: View = { scale: 1, ox: 0, oy: 0 };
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

  /** Fit the scene to a new viewport size and repaint every lit spark. */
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
    this.view = coverView({ width, height }, this.opts.scene, this.opts.focus);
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

  /** Jump to the state the clock says, drop any flare, and schedule the next spark. */
  private resync = (): void => {
    this.stopTimers();
    this.flares = [];
    const target = this.countNow();
    if (target < this.lit) {
      // The clock went backwards (a preview URL, or the device clock was changed): start over.
      this.clearLayer();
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
    return filledCount(this.opts.clock.now(), this.opts.sparks.count, this.opts.countdown);
  }

  private schedule(): void {
    window.clearTimeout(this.timer);
    if (this.lit >= this.opts.sparks.count) return;
    const due = cellDueAt(this.lit + 1, this.opts.sparks.count, this.opts.countdown);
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
    // A few sparks due at once get a flare each; a big backlog (tab asleep, sped-up clock) just appears.
    if (animate && target - this.lit <= 3) {
      for (let i = this.lit; i < target; i++) this.flares.push({ index: i, t0: performance.now() });
    }
    this.paint(this.lit, target);
    this.lit = target;
    this.compose(performance.now());
    this.schedule();
    this.loop();
  };

  /** Keep animating while a flare runs (every frame) or the arc flickers (about 12 fps). */
  private loop(): void {
    if (document.hidden || this.raf !== undefined || this.frameTimer !== undefined) return;
    if (this.flares.length > 0) {
      this.raf = requestAnimationFrame(this.frame);
    } else if (this.opts.arcGlow && !this.reducedMotion && this.lit < this.opts.sparks.count) {
      this.frameTimer = window.setTimeout(() => {
        this.frameTimer = undefined;
        this.frame(performance.now());
      }, GLOW_FRAME_MS);
    }
  }

  private frame = (now: number): void => {
    this.raf = undefined;
    this.flares = this.flares.filter((f) => now - f.t0 < this.opts.flareMs);
    this.compose(now);
    this.loop();
  };

  private clearLayer(): void {
    this.layerCtx.globalCompositeOperation = 'source-over';
    this.layerCtx.clearRect(0, 0, this.layer.width, this.layer.height);
  }

  /** Paint sparks [from, to) onto the layer, batched by kind and brightness. */
  private paint(from: number, to: number): void {
    if (to <= from) return;
    const { sparks, arc } = this.opts;
    const { scale, ox, oy } = this.view;
    const d = this.dpr;
    const ctx = this.layerCtx;
    ctx.globalCompositeOperation = 'lighter';

    // Streak length grows with distance from the arc (faster sparks travel farther).
    const streakUnit = Math.max(1, scale * 0.45) * d;
    const dot = Math.max(1, d * 0.9);
    ctx.lineWidth = Math.max(1, d * 0.75);
    ctx.lineCap = 'round';

    for (let level = 0; level < LEVELS; level++) {
      ctx.strokeStyle = SPARK_COLORS[level];
      ctx.beginPath();
      for (let i = from; i < to; i++) {
        if (sparks.kind[i] !== SPARK || sparks.level[i] !== level) continue;
        const mx = sparks.x[i];
        const my = sparks.y[i];
        const dx = mx - arc.x;
        const dy = my - arc.y;
        const dist = Math.hypot(dx, dy) || 1;
        const len = streakUnit * (0.8 + 3.6 * Math.min(1, dist / 260)) * (0.6 + (i % 7) / 10);
        const hx = (dx / dist) * len * 0.5;
        const hy = (dy / dist) * len * 0.5;
        const sx = (ox + mx * scale) * d;
        const sy = (oy + my * scale) * d;
        ctx.moveTo(sx - hx, sy - hy);
        ctx.lineTo(sx + hx, sy + hy);
      }
      ctx.stroke();

      ctx.fillStyle = GLOW_COLORS[level];
      ctx.beginPath();
      for (let i = from; i < to; i++) {
        if (sparks.kind[i] !== GLOW || sparks.level[i] !== level) continue;
        ctx.rect((ox + sparks.x[i] * scale) * d, (oy + sparks.y[i] * scale) * d, dot, dot);
      }
      ctx.fill();
    }
  }

  /** Screen frame: background, lit sparks, arc glow, flaring sparks. */
  private compose(now: number): void {
    const ctx = this.ctx;
    const { scale, ox, oy } = this.view;
    const d = this.dpr;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, this.opts.canvas.width, this.opts.canvas.height);
    ctx.drawImage(this.layer, 0, 0);
    ctx.globalCompositeOperation = 'lighter';

    if (this.opts.arcGlow) {
      const flicker = this.reducedMotion ? 0.5 : 0.35 + 0.65 * Math.random();
      const ax = (ox + this.opts.arc.x * scale) * d;
      const ay = (oy + this.opts.arc.y * scale) * d;
      const r = 26 * scale * d * (0.85 + 0.3 * flicker);
      this.glow(ax, ay, r, `rgba(255, 236, 210, ${0.1 + 0.16 * flicker})`);
      this.glow(ax, ay, r * 0.18, `rgba(255, 250, 240, ${0.35 + 0.4 * flicker})`);
    }

    for (const flare of this.flares) {
      const e = Math.min(1, (now - flare.t0) / this.opts.flareMs);
      const fade = (1 - e) ** 2;
      const x = (ox + this.opts.sparks.x[flare.index] * scale) * d;
      const y = (oy + this.opts.sparks.y[flare.index] * scale) * d;
      this.glow(x, y, (6 + 10 * (1 - e)) * d, `rgba(255, 228, 190, ${0.9 * fade})`);
      this.glow(x, y, 2.2 * d, `rgba(255, 255, 250, ${fade})`);
    }
  }

  private glow(x: number, y: number, r: number, color: string): void {
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255, 200, 150, 0)');
    this.ctx.fillStyle = g;
    this.ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
