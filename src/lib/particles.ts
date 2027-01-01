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
  /** Gentle drift around the resting spot: radius (px), speed (rad/s), phase (rad). */
  amp: Float32Array;
  speed: Float32Array;
  phase: Float32Array;
}

/** How many particles the whole countdown holds. */
export function totalParticles({ start, end }: Countdown, perDay: number): number {
  return Math.max(1, Math.round(((end - start) / DAY_MS) * perDay));
}

const restingX = (rand: () => number) => 0.02 + rand() * 0.96;

/** A little denser toward the bottom, where the lime settles. */
const restingY = (rand: () => number) => 0.04 + rand() ** 0.75 * 0.93;

/** Deterministic particles: the same count and seed give every visitor the same field. */
export function makeParticles(count: number, seed: number): ParticleSet {
  const rand = mulberry32(seed);
  const set: ParticleSet = {
    count,
    x: new Float32Array(count),
    y: new Float32Array(count),
    size: new Float32Array(count),
    amp: new Float32Array(count),
    speed: new Float32Array(count),
    phase: new Float32Array(count),
  };
  for (let i = 0; i < count; i++) {
    set.x[i] = restingX(rand);
    set.y[i] = restingY(rand);
    // Nearly one size, and all equally bright: big and bright next to small and dim reads as depth.
    set.size[i] = 1.6 + rand() * 0.5;
    set.amp[i] = 1.5 + rand() * 4.5;
    set.speed[i] = 0.2 + rand() * 0.5;
    set.phase[i] = rand() * Math.PI * 2;
  }
  return set;
}

/** An area in CSS px. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Tries at finding a free spot before giving up, in case the boxes cover the whole screen. */
const MAX_TRIES = 50;

/**
 * Resting spots in CSS px on a width × height screen, with none inside `boxes`: a particle that
 * would rest there goes to another random spot. Deterministic, like makeParticles.
 */
export function placeAround(
  set: ParticleSet,
  width: number,
  height: number,
  boxes: Box[],
  seed: number,
): { x: Float32Array; y: Float32Array } {
  const x = new Float32Array(set.count);
  const y = new Float32Array(set.count);
  const taken = (px: number, py: number) =>
    boxes.some((b) => px > b.left && px < b.right && py > b.top && py < b.bottom);
  for (let i = 0; i < set.count; i++) {
    x[i] = set.x[i] * width;
    y[i] = set.y[i] * height;
    if (!taken(x[i], y[i])) continue;
    const rand = mulberry32(seed + i);
    for (let tries = 0; tries < MAX_TRIES && taken(x[i], y[i]); tries++) {
      x[i] = restingX(rand) * width;
      y[i] = restingY(rand) * height;
    }
  }
  return { x, y };
}
