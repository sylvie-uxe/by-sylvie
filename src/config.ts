// All countdown and look-and-feel settings in one place.
// Colors for the text live in src/styles/global.css; spark colors live in src/render/SparkRenderer.ts.

/** Countdown start: Dec 1, 2026, midnight Eastern (EST). */
export const START = Date.parse('2026-12-01T00:00:00-05:00');

/** Countdown end: end of May 31, 2027, Eastern (EDT). Every spark is lit from here on. */
export const DEADLINE = Date.parse('2027-06-01T00:00:00-04:00');

/** The light map the sparks are sampled from (built by scripts/make-scene.mjs). */
export const SCENE_URL = `${import.meta.env.BASE_URL}scene.png`;

/** Size of the light map, in map px. */
export const SCENE = { width: 800, height: 500 };

/** Where the torch meets the metal, in map px. Keep in sync with ARC in scripts/make-scene.mjs. */
export const ARC = { x: 345, y: 382 };

/**
 * How many sparks light up over the whole countdown. 150,000 sparks over 182 days
 * is one new spark about every 105 seconds.
 */
export const SPARK_COUNT = 150_000;

/** Seed for scattering the sparks: the same seed gives every visitor the same picture. */
export const SPARK_SEED = 2027;

/**
 * Lighting order: 0 = strictly nearest the arc first, 1 = random. In between, the light
 * spreads out from the torch, so the welder is the last thing to be fully lit.
 */
export const ORDER_NOISE = 0.35;

/** The point of the scene kept in view when the screen crops it (0–1 across, 0–1 down). */
export const FOCUS = { x: 0.52, y: 0.62 };

/** How long a newly lit spark flares before it settles, in ms. */
export const FLARE_MS = 1600;

/** A faint flicker at the arc, so there is always a hint of where the light comes from. */
export const ARC_GLOW = true;
