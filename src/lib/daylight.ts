// The background brightens from dark to lime as the countdown runs. Colours are '#rrggbb' or
// '#rgb': the build shortens the ones in the stylesheet when it can.

import { progress, type Countdown } from './countdown';

export interface Daylight {
  /** How late the light comes: brightness is elapsed time to this power. */
  curve: number;
  /** The background is completely lime for this long before the countdown ends, ms. */
  fullMs: number;
}

/** How bright it is at time t: 0 is dark, 1 is lime. */
export function daylightAt(t: number, { start, end }: Countdown, { curve, fullMs }: Daylight) {
  return progress(t, { start, end: end - fullMs }) ** curve;
}

function channels(color: string): number[] {
  const hex = color.length === 4 ? color.replace(/[^#]/g, '$&$&') : color;
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

/** The colour `amount` (0–1) of the way from one to the other. */
export function mix(from: string, to: string, amount: number): string {
  const b = channels(to);
  return `#${channels(from)
    .map((a, i) =>
      Math.round(a + (b[i] - a) * amount)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

function luminance(color: string): number {
  const [r, g, b] = channels(color).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two colours, 1 to 21. */
export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
