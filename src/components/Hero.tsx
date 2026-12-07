import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useRef } from 'react';

gsap.registerPlugin(useGSAP);

/** Wait for these faces before the intro, so the text doesn't swap fonts mid-fade. */
const FONTS = ['italic 400 1em "DM Serif Display"', '300 1em "DM Sans Variable"'];

/** Longest wait for the fonts before the intro plays anyway, in ms. */
const FONT_WAIT_MS = 1500;

/** The copy is rendered in two layers. */
const LAYERS = 2;

function Copy({ decorative = false }: { decorative?: boolean }) {
  // The decorative copy uses plain divs so the page has a single h1.
  const Title = decorative ? 'div' : 'h1';
  const Line = decorative ? 'div' : 'p';
  return (
    <>
      <Title className="title">by sylvie</Title>
      <Line className="subtitle">Time is ticking.</Line>
      <Line className="subtitle">Lime is trickling.</Line>
      <Line className="subtitle">Come back when the darkness is gone.</Line>
      <Line className="subtitle subtitle--date">May 2027</Line>
    </>
  );
}

/**
 * The copy, rendered twice in the same place: a light layer (the real text)
 * and a dark layer clipped to the lime area, so letters turn dark exactly
 * where the lime has reached them.
 *
 * Intro: the title, then each subline, fades up in turn. Both layers run on
 * one tween so the dark text never drifts from the light. Skipped when the
 * visitor prefers reduced motion.
 */
export function Hero() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', (ctx) => {
        let active = true;
        // Hidden before the first paint, so the text never flashes in the fallback font.
        gsap.set('.title, .subtitle', { autoAlpha: 0 });

        // Never wait long: if the font is slow or blocked, play the intro in the fallback.
        const fontsLoaded = Promise.all(FONTS.map((font) => document.fonts.load(font)));
        let timer = 0;
        const timeout = new Promise((resolve) => {
          timer = window.setTimeout(resolve, FONT_WAIT_MS);
        });

        Promise.race([fontsLoaded, timeout])
          .catch(() => undefined)
          .then(() => {
            if (!active) return;
            ctx.add(() => {
              const lines = gsap.utils.toArray<HTMLElement>('.title, .subtitle');
              // lines holds each layer's title and sublines in turn; stagger by the
              // line's place within its own layer so both layers stay in step.
              const perLayer = lines.length / LAYERS;

              // fromTo, not from: the lines are hidden right now, so from()
              // would record "hidden" as where they should end up.
              gsap.fromTo(
                lines,
                { y: 14, autoAlpha: 0 },
                {
                  y: 0,
                  autoAlpha: 1,
                  duration: 0.8,
                  ease: 'power3.out',
                  stagger: (i) => (i % perLayer) * 0.18,
                },
              );
            });
          });

        return () => {
          active = false;
          window.clearTimeout(timer);
        };
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="hero-layers">
      <div className="hero hero--ink">
        <Copy />
        <p className="sr-only">The full site launches at the end of May 2027.</p>
      </div>
      <div className="hero hero--dark" aria-hidden="true">
        <Copy decorative />
      </div>
    </div>
  );
}
