import type { Clock } from '../lib/clock';
import { cellDueAt, filledCount, type Countdown } from '../lib/countdown';
import type { ParticleSet } from '../lib/particles';

export interface ParticleRendererOptions {
  canvas: HTMLCanvasElement;
  particles: ParticleSet;
  countdown: Countdown;
  clock: Clock;
  /** Particles that arrived within this window fall in from the top on load. */
  recentMs: number;
  motion: {
    spring: number;
    damping: number;
    gravity: number;
    cursorRadius: number;
    cursorForce: number;
  };
  reducedMotion: boolean;
}

const HIDDEN = 0;
const FALLING = 1;
const RESTING = 2;

/** Longest single timer; recomputed after, since timers drift and background tabs are throttled. */
const MAX_TIMER_MS = 30_000;

/** On load, recent arrivals start falling after this delay, one after another, all within ARRIVAL_SPAN_MS. */
const ARRIVAL_DELAY_MS = 900;
const ARRIVAL_STAGGER_MS = 260;
const ARRIVAL_SPAN_MS = 5000;

/** Longest frame step, so a slow frame doesn't fling particles. */
const MAX_DT = 1 / 30;

/**
 * Lime particles drifting gently around their resting spots. New ones fall from the top
 * when the countdown says so; the cursor pushes nearby particles away and they spring back.
 * Runs outside React. The animation loop pauses while the tab is hidden.
 */
export class ParticleRenderer {
  private readonly opts: ParticleRendererOptions;
  private readonly ctx: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private color = '#b6f23a';

  /** How many particles have arrived so far. */
  private arrived = 0;
  private readonly px: Float32Array;
  private readonly py: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly state: Uint8Array;
  /** performance.now() at which a falling particle is released. */
  private readonly releaseAt: Float64Array;

  private pointer = { x: 0, y: 0, active: false };
  private reducedMotion: boolean;
  private raf: number | undefined;
  private timer: number | undefined;
  private lastFrame = 0;

  constructor(opts: ParticleRendererOptions) {
    this.opts = opts;
    const ctx = opts.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    const n = opts.particles.count;
    this.px = new Float32Array(n);
    this.py = new Float32Array(n);
    this.vx = new Float32Array(n);
    this.vy = new Float32Array(n);
    this.state = new Uint8Array(n);
    this.releaseAt = new Float64Array(n);
    this.reducedMotion = opts.reducedMotion;
    this.color =
      getComputedStyle(document.documentElement).getPropertyValue('--color-lime').trim() ||
      this.color;

    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('pointerdown', this.onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', this.onPointerLeave);
    window.addEventListener('blur', this.onPointerLeave);
    document.addEventListener('visibilitychange', this.onVisibility);

    this.resize(opts.canvas.clientWidth, opts.canvas.clientHeight);
    this.arrive(this.countNow(), true);
    this.schedule();
    this.start();
  }

  resize(width: number, height: number): void {
    const dpr = window.devicePixelRatio || 1;
    if (width === this.width && height === this.height && dpr === this.dpr) return;
    const first = this.width === 0;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.opts.canvas.width = Math.max(1, Math.round(width * dpr));
    this.opts.canvas.height = Math.max(1, Math.round(height * dpr));
    if (!first) {
      // Resting spots scale with the screen: move resting particles straight to their new spots.
      for (let i = 0; i < this.arrived; i++) {
        if (this.state[i] !== RESTING) continue;
        this.px[i] = this.homeX(i, 0);
        this.py[i] = this.homeY(i, 0);
        this.vx[i] = 0;
        this.vy[i] = 0;
      }
    }
    this.draw(performance.now());
  }

  setReducedMotion(value: boolean): void {
    if (value === this.reducedMotion) return;
    this.reducedMotion = value;
    if (value) {
      // Everything goes to rest, still.
      for (let i = 0; i < this.arrived; i++) this.rest(i);
      this.stop();
      this.draw(performance.now());
    } else {
      this.start();
    }
  }

  destroy(): void {
    this.stop();
    window.clearTimeout(this.timer);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerdown', this.onPointerMove);
    document.documentElement.removeEventListener('pointerleave', this.onPointerLeave);
    window.removeEventListener('blur', this.onPointerLeave);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  // --- arrivals -------------------------------------------------------------------------

  private countNow(): number {
    return filledCount(this.opts.clock.now(), this.opts.particles.count, this.opts.countdown);
  }

  /**
   * Bring particles up to `target`. On load, the ones that arrived within the recent window
   * fall in one after another; older ones are already resting. Later, each new one falls.
   */
  private arrive(target: number, onLoad = false): void {
    const now = performance.now();
    const clockNow = this.opts.clock.now();
    let queued = 0;
    // Spread the day's arrivals over a few seconds, however many there are.
    let recentCount = 0;
    if (onLoad) {
      for (let i = this.arrived; i < target; i++) {
        const due = cellDueAt(i + 1, this.opts.particles.count, this.opts.countdown);
        if (clockNow - due < this.opts.recentMs) recentCount++;
      }
    }
    const stagger = Math.min(ARRIVAL_STAGGER_MS, ARRIVAL_SPAN_MS / Math.max(1, recentCount));
    for (let i = this.arrived; i < target; i++) {
      const due = cellDueAt(i + 1, this.opts.particles.count, this.opts.countdown);
      const recent = clockNow - due < this.opts.recentMs;
      const fall = !this.reducedMotion && (onLoad ? recent : target - this.arrived <= 3);
      if (fall) {
        this.state[i] = FALLING;
        this.px[i] = this.homeX(i, 0);
        this.py[i] = -10 - (i % 5) * 8;
        this.vx[i] = 0;
        this.vy[i] = 0;
        this.releaseAt[i] = onLoad ? now + ARRIVAL_DELAY_MS + queued * stagger : now;
        queued++;
      } else {
        this.rest(i);
      }
    }
    this.arrived = Math.max(this.arrived, target);
  }

  private rest(i: number): void {
    this.state[i] = RESTING;
    this.px[i] = this.homeX(i, 0);
    this.py[i] = this.homeY(i, 0);
    this.vx[i] = 0;
    this.vy[i] = 0;
  }

  private schedule(): void {
    window.clearTimeout(this.timer);
    const { count } = this.opts.particles;
    if (this.arrived >= count) return;
    const due = cellDueAt(this.arrived + 1, count, this.opts.countdown);
    const delay = Math.min(MAX_TIMER_MS, Math.max(1, this.opts.clock.realDelayUntil(due)));
    this.timer = window.setTimeout(() => {
      this.arrive(this.countNow());
      this.schedule();
      if (this.reducedMotion) this.draw(performance.now());
    }, delay);
  }

  // --- motion ---------------------------------------------------------------------------

  /** Resting spot plus a slow drift, in CSS px, at time t (seconds). */
  private homeX(i: number, t: number): number {
    const p = this.opts.particles;
    const drift = this.reducedMotion ? 0 : p.amp[i] * Math.sin(t * p.speed[i] + p.phase[i]);
    return p.x[i] * this.width + drift;
  }

  private homeY(i: number, t: number): number {
    const p = this.opts.particles;
    const drift = this.reducedMotion
      ? 0
      : p.amp[i] * 0.8 * Math.cos(t * p.speed[i] * 0.83 + p.phase[i] * 1.7);
    return p.y[i] * this.height + drift;
  }

  private start(): void {
    if (this.reducedMotion || document.hidden || this.raf !== undefined) return;
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private stop(): void {
    if (this.raf !== undefined) cancelAnimationFrame(this.raf);
    this.raf = undefined;
  }

  private frame = (now: number): void => {
    this.raf = undefined;
    const dt = Math.min(MAX_DT, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.step(now, dt);
    this.draw(now);
    this.raf = requestAnimationFrame(this.frame);
  };

  private step(now: number, dt: number): void {
    const { spring, damping, gravity, cursorRadius, cursorForce } = this.opts.motion;
    const t = now / 1000;
    const { x: mx, y: my, active } = this.pointer;
    const r2 = cursorRadius * cursorRadius;

    for (let i = 0; i < this.arrived; i++) {
      const s = this.state[i];
      if (s === HIDDEN) continue;
      let ax = 0;
      let ay = 0;

      if (s === FALLING) {
        if (now < this.releaseAt[i]) continue;
        const hy = this.homeY(i, t);
        ay = gravity;
        ax = (this.homeX(i, t) - this.px[i]) * 2;
        this.vy[i] += ay * dt;
        this.vx[i] += ax * dt;
        this.px[i] += this.vx[i] * dt;
        this.py[i] += this.vy[i] * dt;
        if (this.py[i] >= hy) {
          // Land with a small bounce, then the spring takes over.
          this.py[i] = hy;
          this.vy[i] *= -0.22;
          this.state[i] = RESTING;
        }
        continue;
      }

      ax = (this.homeX(i, t) - this.px[i]) * spring - this.vx[i] * damping;
      ay = (this.homeY(i, t) - this.py[i]) * spring - this.vy[i] * damping;

      if (active) {
        const dx = this.px[i] - mx;
        const dy = this.py[i] - my;
        const d2 = dx * dx + dy * dy;
        if (d2 < r2 && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const falloff = 1 - d / cursorRadius;
          const f = cursorForce * falloff * falloff;
          ax += (dx / d) * f;
          ay += (dy / d) * f;
        }
      }

      this.vx[i] += ax * dt;
      this.vy[i] += ay * dt;
      this.px[i] += this.vx[i] * dt;
      this.py[i] += this.vy[i] * dt;
    }
  }

  private draw(now: number): void {
    const { ctx } = this;
    const p = this.opts.particles;
    const d = this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.opts.canvas.width, this.opts.canvas.height);
    ctx.fillStyle = this.color;
    for (let i = 0; i < this.arrived; i++) {
      const s = this.state[i];
      if (s === HIDDEN || (s === FALLING && now < this.releaseAt[i])) continue;
      const size = p.size[i] * d;
      ctx.globalAlpha = p.alpha[i];
      ctx.fillRect(this.px[i] * d - size / 2, this.py[i] * d - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  // --- events ---------------------------------------------------------------------------

  private onPointerMove = (event: PointerEvent): void => {
    const rect = this.opts.canvas.getBoundingClientRect();
    this.pointer.x = event.clientX - rect.left;
    this.pointer.y = event.clientY - rect.top;
    this.pointer.active = true;
  };

  private onPointerLeave = (): void => {
    this.pointer.active = false;
  };

  private onVisibility = (): void => {
    if (document.hidden) {
      this.stop();
      return;
    }
    // Catch up on anything that arrived while the tab was hidden: it is simply there.
    const target = this.countNow();
    for (let i = this.arrived; i < target; i++) this.rest(i);
    this.arrived = Math.max(this.arrived, target);
    this.schedule();
    this.start();
    this.draw(performance.now());
  };
}
