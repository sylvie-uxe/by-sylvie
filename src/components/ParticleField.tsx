import { useEffect, useRef } from 'react';
import { DEADLINE, MOTION, PER_DAY, RECENT_MS, SEED, START } from '../config';
import { prefersReducedMotion, usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { createClock } from '../lib/clock';
import { makeParticles, totalParticles } from '../lib/particles';
import { ParticleRenderer } from '../render/ParticleRenderer';

const RESIZE_DEBOUNCE_MS = 100;

/** The lime particle field. Decorative: hidden from assistive tech. */
export function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<ParticleRenderer | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const countdown = { start: START, end: DEADLINE };
    const renderer = new ParticleRenderer({
      canvas,
      particles: makeParticles(totalParticles(countdown, PER_DAY), SEED),
      countdown,
      clock: createClock(window.location.search),
      recentMs: RECENT_MS,
      motion: MOTION,
      reducedMotion: prefersReducedMotion(),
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
