// All countdown and look-and-feel settings in one place.
// Text colors live in src/styles/global.css; the particle color is --color-lime there too.

/** Countdown start: Dec 1, 2026, midnight Eastern (EST). */
export const START = Date.parse('2026-12-01T00:00:00-05:00');

/** Countdown end: end of May 31, 2027, Eastern (EDT). */
export const DEADLINE = Date.parse('2027-06-01T00:00:00-04:00');

/**
 * New particles per day. 40 a day over 182 days is about 7,300 particles on launch day,
 * one new particle every 36 minutes.
 */
export const PER_DAY = 40;

/** Seed for where particles rest: the same seed gives every visitor the same picture. */
export const SEED = 2027;

/** On each visit, particles that arrived within this window fall in from the top. */
export const RECENT_MS = 24 * 60 * 60 * 1000;

/** Particle motion, in CSS px and seconds. */
export const MOTION = {
  /** Pull back toward the resting spot (spring stiffness). */
  spring: 14,
  /** How quickly motion settles (damping). */
  damping: 4.5,
  /** Gravity for falling particles, px/s². */
  gravity: 1100,
  /** The cursor pushes particles within this radius, px. */
  cursorRadius: 120,
  /** How hard the cursor pushes, px/s² at its centre. */
  cursorForce: 5200,
};
