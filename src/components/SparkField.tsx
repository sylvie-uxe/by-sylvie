import { useEffect, useRef } from 'react';
import {
  DEADLINE,
  FLARE_MS,
  FRAME,
  GAMMA,
  ORDER_NOISE,
  SCENE_URL,
  SEED,
  SOURCE,
  SOURCE_GLOW,
  START,
  STEPS,
  VIGNETTE,
} from '../config';
import { prefersReducedMotion, usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { createClock } from '../lib/clock';
import { buildSteps, loadLightMap } from '../lib/scene';
import { SparkRenderer } from '../render/SparkRenderer';

const RESIZE_DEBOUNCE_MS = 100;

/** The pixel art, lit one step at a time. Decorative: hidden from assistive tech. */
export function SparkField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<SparkRenderer | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let timeout: number | undefined;
    let observer: ResizeObserver | undefined;

    loadLightMap(SCENE_URL)
      .then((map) => {
        if (cancelled) return;
        const steps = buildSteps(map, {
          seed: SEED,
          source: SOURCE,
          orderNoise: ORDER_NOISE,
          steps: STEPS,
          vignette: VIGNETTE,
          gamma: GAMMA,
        });
        const renderer = new SparkRenderer({
          canvas,
          steps,
          countdown: { start: START, end: DEADLINE },
          clock: createClock(window.location.search),
          source: SOURCE,
          frame: FRAME,
          flareMs: FLARE_MS,
          sourceGlow: SOURCE_GLOW,
          reducedMotion: prefersReducedMotion(),
        });
        rendererRef.current = renderer;
        canvas.classList.add('is-ready');
        observer = new ResizeObserver(() => {
          window.clearTimeout(timeout);
          timeout = window.setTimeout(
            () => renderer.resize(canvas.clientWidth, canvas.clientHeight),
            RESIZE_DEBOUNCE_MS,
          );
        });
        observer.observe(canvas);
      })
      .catch((error: unknown) => {
        // The page still works without the art: dark background and the text.
        console.warn('Spark art unavailable:', error);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      observer?.disconnect();
      rendererRef.current?.destroy();
      rendererRef.current = null;
    };
  }, []);

  useEffect(() => {
    rendererRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  return <canvas ref={canvasRef} className="field" aria-hidden="true" />;
}
