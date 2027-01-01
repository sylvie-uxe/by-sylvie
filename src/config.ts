// All countdown and look-and-feel settings in one place.
// Text colors live in src/styles/global.css. The art is shown in white only.

/** Countdown start: Dec 1, 2026, midnight Eastern (EST). */
export const START = Date.parse('2026-12-01T00:00:00-05:00');

/** Countdown end: end of May 31, 2027, Eastern (EDT). The art is fully lit from here on. */
export const DEADLINE = Date.parse('2027-06-01T00:00:00-04:00');

/** The pixel art, as one grey pixel per art pixel (built by scripts/make-scene.mjs). */
export const SCENE_URL = `${import.meta.env.BASE_URL}scene.png`;

/** Where the spark shower comes from (the ladle's lip), in art pixels: the light spreads out from here. */
export const SOURCE = { x: 125, y: 140 };

/**
 * Most steps a pixel takes to reach full brightness. The brightest pixels warm up in 4
 * steps, the dimmest in 1: about 51,000 steps over 182 days, one every 5 minutes or so.
 */
export const STEPS = 4;

/** Seed for the lighting order: the same seed gives every visitor the same picture. */
export const SEED = 2027;

/** Lighting order: 0 = strictly nearest the source first, 1 = random. */
export const ORDER_NOISE = 0.35;

/** How big the art is on screen: it sits in the middle, with darkness all around it. */
export const FRAME = {
  /** Share of the screen width on wide screens. */
  share: 0.6,
  /** Share of the screen width on phones. */
  narrowShare: 0.94,
  narrowBelow: 640,
  /** Share of the screen height, at most. */
  heightShare: 0.62,
  /** On phones the art sits above the message, centred at this share of the screen height. */
  narrowCenterY: 0.3,
};

/** Fade the art's edges into the darkness instead of showing a hard rectangle. */
export const VIGNETTE = true;

/**
 * Brightness curve for the art. With the colour removed, orange sparks turn mid-grey;
 * below 1 lifts them back toward white while dark areas stay dark.
 */
export const GAMMA = 0.45;

/** How long a newly brightened pixel flares before it settles, in ms. */
export const FLARE_MS = 1600;

/** A faint flicker at the source, so there is always a hint of where the light comes from. */
export const SOURCE_GLOW = true;
