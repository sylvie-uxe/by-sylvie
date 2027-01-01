// All countdown and look-and-feel settings in one place.
// Colors live in src/styles/global.css; the particles and the message use --color-accent there.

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

/** The background brightens from dark to lime as the countdown runs. */
export const DAYLIGHT = {
  /**
   * How late the light comes. With 2 it is a quarter of the way to lime halfway through the
   * countdown, and half of the way at 70%. 1 is steady; higher stays dark longer.
   */
  curve: 2,
  /** The background is fully lime for this long before DEADLINE: the last day. */
  fullMs: 24 * 60 * 60 * 1000,
};

/** Particle motion, in CSS px and seconds. */
export const MOTION = {
  /** Pull back toward the resting spot (spring stiffness). */
  spring: 14,
  /** How quickly motion settles (damping). */
  damping: 4.5,
  /**
   * New particles enter at speed and slow down all the way to their spot (ease-out), then dip
   * just past it and settle. Less damping means a faster entrance and a bigger bounce; a
   * stiffer spring makes the whole fall quicker.
   */
  fallSpring: 6.5,
  fallDamping: 3.8,
};

/** The cursor (or a finger), the same for the particles and the message. */
export const CURSOR = {
  /** It pushes everything within this radius, px. */
  radius: 100,
  /** How far it pushes, px: with 200, it clears a circle about 50 px in radius. */
  push: 200,
};

/** The message's dots, in CSS px and seconds. Tighter than the field, so the text re-forms fast. */
export const TEXT_MOTION = {
  /** Grid the letters are cut into: smaller means more dots and crisper text. */
  dot: 0.5,
  spring: 38,
  damping: 6.5,
  /** How far dots wander while at rest. Keep well under `dot`, or the text blurs. */
  drift: 0.12,
  /** Extra dots, as a share of the text's own, that float up to looseDrift px off the letters. */
  looseShare: 0.02,
  looseDrift: 4,
};
