// All countdown and look-and-feel settings in one place.
// Text colors live in src/styles/global.css. The scene is black and white: see src/render/SparkRenderer.ts.

/** Countdown start: Dec 1, 2026, midnight Eastern (EST). */
export const START = Date.parse('2026-12-01T00:00:00-05:00');

/** Countdown end: end of May 31, 2027, Eastern (EDT). Every spark is lit from here on. */
export const DEADLINE = Date.parse('2027-06-01T00:00:00-04:00');

/** The light map the sparks are sampled from (built by scripts/make-scene.mjs). */
export const SCENE_URL = `${import.meta.env.BASE_URL}scene.png`;

/** Size of the light map, in map px. */
export const SCENE = { width: 800, height: 450 };

/** Where the spark shower comes from, in map px: the light spreads out from here. */
export const ARC = { x: 410, y: 150 };

/**
 * How many sparks light up over the whole countdown. 60,000 sparks over 182 days is one
 * new spark about every 4½ minutes. More sparks light up more often but crowd together
 * on launch day; fewer stay crisp, with darkness between them.
 */
export const SPARK_COUNT = 60_000;

/** Seed for scattering the sparks: the same seed gives every visitor the same picture. */
export const SPARK_SEED = 2027;

/**
 * Lighting order: 0 = strictly nearest the source first, 1 = random. In between, the light
 * spreads out from the shower, and the figure on the walkway emerges as it fills in around her.
 */
export const ORDER_NOISE = 0.35;

/** The point of the scene kept in view when the screen crops it (0–1 across, 0–1 down). */
export const FOCUS = { x: 0.36, y: 0.55 };

/** How long a newly lit spark flares before it settles, in ms. */
export const FLARE_MS = 1600;

/** A faint flicker at the source, so there is always a hint of where the light comes from. */
export const ARC_GLOW = true;
