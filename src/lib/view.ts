/**
 * Where the art sits on screen, in device pixels: a centred frame, each art pixel a
 * whole number of device pixels wide so the pixels stay perfectly crisp.
 */
export interface Frame {
  /** Size of one art pixel, in device px. */
  cell: number;
  /** Top-left corner of the art, in device px. */
  x: number;
  y: number;
}

export interface FrameOptions {
  /** Share of the viewport width the art may take on wide screens, and on narrow ones. */
  share: number;
  narrowShare: number;
  /** Viewports narrower than this (CSS px) count as narrow. */
  narrowBelow: number;
  /** Share of the viewport height the art may take. */
  heightShare: number;
  /** On narrow screens, where the art's centre sits, as a share of the viewport height (above the message). */
  narrowCenterY: number;
}

export function frameFor(
  viewport: { width: number; height: number },
  dpr: number,
  art: { width: number; height: number },
  opts: FrameOptions,
): Frame {
  const narrow = viewport.width < opts.narrowBelow;
  const share = narrow ? opts.narrowShare : opts.share;
  const maxW = viewport.width * share * dpr;
  const maxH = viewport.height * opts.heightShare * dpr;
  const fit = Math.min(maxW / art.width, maxH / art.height);
  // Whole device pixels per art pixel. Wide screens round up when the target is within 30%
  // (so 1× screens get 2 px cells, a bit larger than the share, rather than 1 px cells, far
  // smaller). Phones always round up: the art may run past the sides, where it fades out anyway.
  const cell = Math.max(1, narrow ? Math.ceil(fit) : Math.floor(fit + 0.3));
  const pw = Math.round(viewport.width * dpr);
  const ph = Math.round(viewport.height * dpr);
  const centerY = narrow ? ph * opts.narrowCenterY : ph / 2;
  return {
    cell,
    x: Math.round((pw - cell * art.width) / 2),
    y: Math.round(centerY - (cell * art.height) / 2),
  };
}
