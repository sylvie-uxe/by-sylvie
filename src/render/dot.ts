/** A circle this much wider than a square covers the same area, so round dots look as bright. */
const ROUND = 2 / Math.sqrt(Math.PI);

/** Fill a round dot centred on (x, y) with the area of a `size` × `size` square. */
export function fillDot(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.beginPath();
  ctx.arc(x, y, (size * ROUND) / 2, 0, Math.PI * 2);
  ctx.fill();
}
