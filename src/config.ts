// All countdown and look-and-feel settings in one place.
// Colors live in src/styles/global.css (--color-dark, --color-lime, --color-ink).

/** Countdown start: Dec 1, 2026, midnight Eastern (EST). */
export const START = Date.parse('2026-12-01T00:00:00-05:00');

/** Countdown end: end of May 31, 2027, Eastern (EDT). The screen is fully lime from here on. */
export const DEADLINE = Date.parse('2027-06-01T00:00:00-04:00');

/** Size of one pixel cell, in CSS px. */
export const CELL_SIZE = 2;

/** Time for a drop to fall the full height of the screen, in ms. Shorter falls are quicker (gravity). */
export const FALL_MS = 900;

/** On first load, sweep the fill up from empty to the current level before the live drip starts. */
export const INTRO_RISE = false;

/** How long the intro rise takes, in ms. */
export const INTRO_MS = 1200;
