import { describe, expect, it } from 'vitest';
import { dotsFromAlpha } from './textDots';

/** An 8 × 8 image with the given pixels fully inked. */
function image(inked: (x: number, y: number) => boolean): Uint8Array {
  return Uint8Array.from({ length: 64 }, (_, i) => (inked(i % 8, Math.floor(i / 8)) ? 255 : 0));
}

describe('dotsFromAlpha', () => {
  it('puts nothing where there is no ink', () => {
    expect(
      dotsFromAlpha(
        image(() => false),
        8,
        8,
        4,
      ),
    ).toEqual([]);
  });

  it('puts one centred dot in each full cell', () => {
    const dots = dotsFromAlpha(
      image(() => true),
      8,
      8,
      4,
    );
    expect(dots).toHaveLength(4);
    expect(dots[0]).toEqual({ x: 2, y: 2, ink: 1 });
    expect(dots[3]).toEqual({ x: 6, y: 6, ink: 1 });
  });

  it('follows the ink inside a partly filled cell', () => {
    // A vertical stroke, one pixel wide, at the right edge of the first column of cells.
    const dots = dotsFromAlpha(
      image((x) => x === 3),
      8,
      8,
      4,
    );
    expect(dots).toHaveLength(2);
    expect(dots[0]).toEqual({ x: 3.5, y: 2, ink: 0.25 });
  });

  it('ignores specks', () => {
    expect(
      dotsFromAlpha(
        image((x, y) => x === 0 && y === 0),
        8,
        8,
        4,
      ),
    ).toEqual([]);
  });
});
