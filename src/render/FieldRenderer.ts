import { cellDueAt, filledCount, type Countdown } from '../lib/countdown';
import { cellSlot, cellXY, fillTop, makeGrid, rowOrder, type Grid } from '../lib/grid';
import type { Clock } from '../lib/clock';

export interface FieldRendererOptions {
  canvas: HTMLCanvasElement;
  countdown: Countdown;
  clock: Clock;
  cellSize: number;
  fallMs: number;
  introRise: boolean;
  introMs: number;
  reducedMotion: boolean;
  /** Element that receives the --fill-top custom property. */
  root: HTMLElement;
}

interface Drop {
  index: number;
  x: number;
  targetY: number;
  t0: number;
  duration: number;
}

interface Intro {
  t0: number;
  target: number;
}

/** Longest single timer; recomputed after, since timers drift and background tabs are throttled. */
const MAX_TIMER_MS = 30_000;

/**
 * Draws the pixel field on a canvas and runs the drip. Lives outside React,
 * so drops never cause re-renders. The animation loop only runs while a drop
 * is falling (or during the optional intro rise).
 */
export class FieldRenderer {
  private readonly opts: FieldRendererOptions;
  private readonly ctx: CanvasRenderingContext2D;
  private grid: Grid;
  private dpr = 1;
  private filled = 0;
  private reducedMotion: boolean;
  private colors = { dark: '#111110', lime: '#b6f23a' };
  private order: { row: number; cols: number; values: Uint32Array } | null = null;
  private timer: number | undefined;
  private raf: number | undefined;
  private drop: Drop | null = null;
  private intro: Intro | null = null;
  private lastFillTop = -1;

  constructor(opts: FieldRendererOptions) {
    this.opts = opts;
    const ctx = opts.canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    this.reducedMotion = opts.reducedMotion;
    this.grid = makeGrid(1, 1, opts.cellSize);
    this.readColors();
    document.addEventListener('visibilitychange', this.resync);
    this.resize(opts.canvas.clientWidth, opts.canvas.clientHeight, true);
  }

  /** Rebuild the grid for a new viewport size. The fill height stays the same. */
  resize(width: number, height: number, first = false): void {
    const dpr = window.devicePixelRatio || 1;
    if (!first && width === this.grid.width && height === this.grid.height && dpr === this.dpr)
      return;

    this.dpr = dpr;
    this.opts.canvas.width = Math.round(width * dpr);
    this.opts.canvas.height = Math.round(height * dpr);
    this.ctx.imageSmoothingEnabled = false;
    this.grid = makeGrid(width, height, this.opts.cellSize);
    this.order = null;

    if (first && this.opts.introRise && !this.reducedMotion) {
      const target = this.countNow();
      if (target > 0) {
        this.stop();
        this.intro = { t0: performance.now(), target };
        this.raf = requestAnimationFrame(this.frame);
        return;
      }
    }
    this.resync();
  }

  setReducedMotion(value: boolean): void {
    if (value === this.reducedMotion) return;
    this.reducedMotion = value;
    if (value && (this.drop || this.intro)) this.resync();
  }

  destroy(): void {
    this.stop();
    document.removeEventListener('visibilitychange', this.resync);
  }

  /** Drop any animation, jump to the state the clock says, and schedule the next cell. */
  private resync = (): void => {
    this.stop();
    this.filled = this.countNow();
    this.drawStatic(this.filled);
    this.emitFillTop(this.filled);
    this.schedule();
  };

  private stop(): void {
    window.clearTimeout(this.timer);
    if (this.raf !== undefined) cancelAnimationFrame(this.raf);
    this.timer = undefined;
    this.raf = undefined;
    this.drop = null;
    this.intro = null;
  }

  private countNow(): number {
    return filledCount(this.opts.clock.now(), this.grid.total, this.opts.countdown);
  }

  private schedule(): void {
    window.clearTimeout(this.timer);
    if (this.filled >= this.grid.total) return;
    const due = cellDueAt(this.filled + 1, this.grid.total, this.opts.countdown);
    const delay = Math.min(MAX_TIMER_MS, Math.max(1, this.opts.clock.realDelayUntil(due)));
    this.timer = window.setTimeout(this.tick, delay);
  }

  private tick = (): void => {
    this.timer = undefined;
    const target = this.countNow();
    if (target <= this.filled) {
      this.schedule();
      return;
    }
    if (target === this.filled + 1 && !this.reducedMotion && !document.hidden) {
      this.startDrop(this.filled);
      return;
    }
    // More than one cell is due (tab was asleep, or a sped-up clock): catch up without a burst of drops.
    this.resync();
  };

  private startDrop(index: number): void {
    const { grid } = this;
    const { row, k } = cellSlot(index, grid);
    const col = this.rowOrder(row)[k];
    const { x, y } = cellXY(row, col, grid);
    const distance = Math.max(0, y + grid.cell);
    // Gravity: fall time grows with the square root of the distance.
    const duration = Math.max(
      120,
      this.opts.fallMs * Math.sqrt(distance / (grid.height + grid.cell)),
    );
    this.drop = { index, x, targetY: y, t0: performance.now(), duration };
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number): void => {
    this.raf = undefined;

    if (this.intro) {
      const e = Math.min(1, (now - this.intro.t0) / this.opts.introMs);
      const eased = 1 - (1 - e) ** 3;
      const count = Math.floor(this.intro.target * eased);
      this.drawStatic(count);
      this.emitFillTop(count);
      if (e >= 1) this.resync();
      else this.raf = requestAnimationFrame(this.frame);
      return;
    }

    const drop = this.drop;
    if (!drop) return;
    const { cell } = this.grid;
    const e = Math.min(1, (now - drop.t0) / drop.duration);

    if (e >= 1) {
      this.drop = null;
      this.filled = Math.max(drop.index + 1, this.countNow());
      this.drawStatic(this.filled);
      this.emitFillTop(this.filled);
      this.schedule();
      return;
    }

    const y = -cell + (drop.targetY + cell) * e * e;
    this.drawStatic(this.filled);
    const ctx = this.ctx;
    ctx.fillStyle = this.colors.lime;
    // A short fading trail above the drop, longer as it speeds up.
    const trail = [0.4, 0.22, 0.1];
    trail.forEach((alpha, i) => {
      ctx.globalAlpha = alpha * e;
      this.rect(drop.x, y - (i + 1) * cell, cell, cell);
    });
    ctx.globalAlpha = 1;
    this.rect(drop.x, y, cell, cell);
    this.raf = requestAnimationFrame(this.frame);
  };

  /** Paint the field with `count` lit cells: one rect for the full rows, then the partial row cell by cell. */
  private drawStatic(count: number): void {
    const { ctx, grid } = this;
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.colors.dark;
    ctx.fillRect(0, 0, this.opts.canvas.width, this.opts.canvas.height);

    ctx.fillStyle = this.colors.lime;
    const fullRows = Math.floor(count / grid.cols);
    if (fullRows > 0) {
      this.rect(0, grid.height - fullRows * grid.cell, grid.cols * grid.cell, fullRows * grid.cell);
    }
    const partial = count < grid.total ? count % grid.cols : 0;
    if (partial > 0) {
      const order = this.rowOrder(fullRows);
      for (let k = 0; k < partial; k++) {
        const { x, y } = cellXY(fullRows, order[k], grid);
        this.rect(x, y, grid.cell, grid.cell);
      }
    }
  }

  /** Fill a rect given in CSS px, snapped to device pixels so adjacent cells never show seams. */
  private rect(x: number, y: number, w: number, h: number): void {
    const d = this.dpr;
    const x0 = Math.round(x * d);
    const y0 = Math.round(y * d);
    this.ctx.fillRect(x0, y0, Math.round((x + w) * d) - x0, Math.round((y + h) * d) - y0);
  }

  private rowOrder(row: number): Uint32Array {
    const cols = this.grid.cols;
    if (!this.order || this.order.row !== row || this.order.cols !== cols) {
      this.order = { row, cols, values: rowOrder(row, cols) };
    }
    return this.order.values;
  }

  private emitFillTop(count: number): void {
    const px = fillTop(count, this.grid);
    if (px === this.lastFillTop) return;
    this.lastFillTop = px;
    this.opts.root.style.setProperty('--fill-top', `${px}px`);
  }

  private readColors(): void {
    const styles = getComputedStyle(document.documentElement);
    this.colors = {
      dark: styles.getPropertyValue('--color-dark').trim() || this.colors.dark,
      lime: styles.getPropertyValue('--color-lime').trim() || this.colors.lime,
    };
  }
}
