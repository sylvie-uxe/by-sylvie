import { useLayoutEffect, useState } from 'react';
import { DAYLIGHT, DEADLINE, START } from '../config';
import type { Clock } from '../lib/clock';
import { contrast, daylightAt, mix } from '../lib/daylight';

const UPDATE_MS = 1000;

/**
 * Brightens the page's background with the countdown, by setting --color-background (and the
 * browser bar on phones). Returns true once dark text reads better on it than lime.
 */
export function useDaylight(clock: Clock): boolean {
  const [bright, setBright] = useState(false);

  // Before the first paint, so the page never flashes dark.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const style = getComputedStyle(root);
    const dark = style.getPropertyValue('--color-dark').trim();
    const lime = style.getPropertyValue('--color-lime').trim();
    const bar = document.querySelector('meta[name="theme-color"]');
    let shown = '';

    const update = () => {
      const light = daylightAt(clock.now(), { start: START, end: DEADLINE }, DAYLIGHT);
      const background = mix(dark, lime, light);
      if (background === shown) return;
      shown = background;
      root.style.setProperty('--color-background', background);
      bar?.setAttribute('content', background);
      setBright(contrast(dark, background) > contrast(lime, background));
    };

    update();
    const timer = window.setInterval(update, UPDATE_MS);
    return () => window.clearInterval(timer);
  }, [clock]);

  return bright;
}
