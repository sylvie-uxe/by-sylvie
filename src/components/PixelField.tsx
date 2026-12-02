import { useEffect, useRef } from 'react';
import { CELL_SIZE, DEADLINE, FALL_MS, INTRO_MS, INTRO_RISE, START } from '../config';
import { prefersReducedMotion, usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { createClock } from '../lib/clock';
import { FieldRenderer } from '../render/FieldRenderer';

const RESIZE_DEBOUNCE_MS = 100;

/** The lime pixel field. Decorative: hidden from assistive tech. */
export function PixelField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<FieldRenderer | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new FieldRenderer({
      canvas,
      countdown: { start: START, end: DEADLINE },
      clock: createClock(window.location.search),
      cellSize: CELL_SIZE,
      fallMs: FALL_MS,
      introRise: INTRO_RISE,
      introMs: INTRO_MS,
      reducedMotion: prefersReducedMotion(),
      root: document.documentElement,
    });
    rendererRef.current = renderer;

    let timeout: number | undefined;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(
        () => renderer.resize(canvas.clientWidth, canvas.clientHeight),
        RESIZE_DEBOUNCE_MS,
      );
    });
    observer.observe(canvas);

    return () => {
      window.clearTimeout(timeout);
      observer.disconnect();
      renderer.destroy();
      rendererRef.current = null;
    };
  }, []);

  useEffect(() => {
    rendererRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  return <canvas ref={canvasRef} className="field" aria-hidden="true" />;
}
