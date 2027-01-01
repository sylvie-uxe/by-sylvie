import { useEffect, useRef } from 'react';
import {
  ARC,
  ARC_GLOW,
  DEADLINE,
  FLARE_MS,
  FOCUS,
  ORDER_NOISE,
  SCENE,
  SCENE_URL,
  SPARK_COUNT,
  SPARK_SEED,
  START,
} from '../config';
import { prefersReducedMotion, usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { createClock } from '../lib/clock';
import { loadLightMap, sampleSparks } from '../lib/scene';
import { SparkRenderer } from '../render/SparkRenderer';

const RESIZE_DEBOUNCE_MS = 100;

/** The welding scene, lit one spark at a time. Decorative: hidden from assistive tech. */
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
        const sparks = sampleSparks(map, {
          count: SPARK_COUNT,
          seed: SPARK_SEED,
          arc: ARC,
          orderNoise: ORDER_NOISE,
        });
        const renderer = new SparkRenderer({
          canvas,
          sparks,
          countdown: { start: START, end: DEADLINE },
          clock: createClock(window.location.search),
          scene: SCENE,
          arc: ARC,
          focus: FOCUS,
          flareMs: FLARE_MS,
          arcGlow: ARC_GLOW,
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
        // The page still works without the scene: dark background and the text.
        console.warn('Spark scene unavailable:', error);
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
