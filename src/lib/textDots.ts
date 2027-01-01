/** One dot of a letter: its centre, and how much ink its cell holds (0–1). */
export interface Dot {
  x: number;
  y: number;
  ink: number;
}

/** Cells with less ink than this are left empty. */
const MIN_INK = 0.12;

/**
 * Turn rendered text into dots: one per `cell` × `cell` block of pixels that has ink in it.
 * Each dot sits at the centre of its block's ink rather than of the block, so the letters
 * keep their curves. `alpha` holds one value (0–255) per pixel, row by row; results are in
 * the same pixels.
 */
export function dotsFromAlpha(
  alpha: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  cell: number,
): Dot[] {
  const dots: Dot[] = [];
  for (let top = 0; top < height; top += cell) {
    for (let left = 0; left < width; left += cell) {
      let sum = 0;
      let sumX = 0;
      let sumY = 0;
      for (let y = top; y < Math.min(top + cell, height); y++) {
        for (let x = left; x < Math.min(left + cell, width); x++) {
          const a = alpha[y * width + x];
          sum += a;
          sumX += a * (x + 0.5);
          sumY += a * (y + 0.5);
        }
      }
      const ink = sum / (255 * cell * cell);
      if (ink >= MIN_INK) dots.push({ x: sumX / sum, y: sumY / sum, ink });
    }
  }
  return dots;
}
