import type { Countdown } from './countdown';
import { mulberry32 } from './prng';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Every particle of the countdown, in arrival order. Resting spots are in viewport
 * fractions (0–1), so the field scales with the screen.
 */
export interface ParticleSet {
  count: number;
  /** Resting spot, 0–1 across and 0–1 down. */
  x: Float32Array;
  y: Float32Array;
  /** Dot size, CSS px. */
  size: Float32Array;
  /** Opacity, 0–1. */
  alpha: Float32Array;
  /** Gentle drift around the resting spot: radius (px), speed (rad/s), phase (rad). */
  amp: Float32Array;
  speed: Float32Array;
  phase: Float32Array;
}

/** How many particles the whole countdown holds. */
export function totalParticles({ start, end }: Countdown, perDay: number): number {
  return Math.max(1, Math.round(((end - start) / DAY_MS) * perDay));
}

/** Deterministic particles: the same count and seed give every visitor the same field. */
export function makeParticles(count: number, seed: number): ParticleSet {
  const rand = mulberry32(seed);
  const set: ParticleSet = {
    count,
    x: new Float32Array(count),
    y: new Float32Array(count),
    size: new Float32Array(count),
    alpha: new Float32Array(count),
    amp: new Float32Array(count),
    speed: new Float32Array(count),
    phase: new Float32Array(count),
  };
  for (let i = 0; i < count; i++) {
    set.x[i] = 0.02 + rand() * 0.96;
    // A little denser toward the bottom, where the lime settles.
    set.y[i] = 0.04 + rand() ** 0.75 * 0.93;
    set.size[i] = 1.2 + rand() * 1.5;
    set.alpha[i] = 0.45 + rand() * 0.55;
    set.amp[i] = 1.5 + rand() * 4.5;
    set.speed[i] = 0.2 + rand() * 0.5;
    set.phase[i] = rand() * Math.PI * 2;
  }
  return set;
}
