import { useEffect, useRef, type RefObject } from 'react';
import { CURSOR, DEADLINE, MOTION, PER_DAY, RECENT_MS, SEED, START, TEXT_MOTION } from '../config';
import { prefersReducedMotion, usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import type { Clock } from '../lib/clock';
import { fontReady } from '../lib/font';
import { makeParticles, totalParticles } from '../lib/particles';
import { ParticleRenderer } from '../render/ParticleRenderer';

const RESIZE_DEBOUNCE_MS = 100;

/**
 * The lime particle field, with the message drawn in it as dots. Decorative: hidden from
 * assistive tech, which reads the real text in `message`, one child element per line.
 */
export function ParticleField({
  message,
  clock,
  bright,
}: {
  message: RefObject<HTMLElement | null>;
  clock: Clock;
  /** The background is bright: draw the message dark. */
  bright: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<ParticleRenderer | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const text = message.current;
    if (!canvas || !text) return;
    const countdown = { start: START, end: DEADLINE };
    const renderer = new ParticleRenderer({
      canvas,
      particles: makeParticles(totalParticles(countdown, PER_DAY), SEED),
      countdown,
      clock,
      recentMs: RECENT_MS,
      motion: MOTION,
      cursor: CURSOR,
      lines: Array.from(text.children) as HTMLElement[],
      textMotion: TEXT_MOTION,
      seed: SEED,
      reducedMotion: prefersReducedMotion(),
    });
    rendererRef.current = renderer;

    let active = true;
    fontReady().then(() => {
      if (active) renderer.showText();
    });

    let timeout: number | undefined;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(
        () => renderer.resize(canvas.clientWidth, canvas.clientHeight),
        RESIZE_DEBOUNCE_MS,
      );
    });
    observer.observe(canvas);
    observer.observe(text);

    return () => {
      active = false;
      window.clearTimeout(timeout);
      observer.disconnect();
      renderer.destroy();
      rendererRef.current = null;
    };
  }, [message, clock]);

  useEffect(() => {
    rendererRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    rendererRef.current?.setBright(bright);
  }, [bright]);

  return <canvas ref={canvasRef} className="field" aria-hidden="true" />;
}
