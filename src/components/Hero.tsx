import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useRef } from 'react';
import logo from '../assets/logo.svg';

gsap.registerPlugin(useGSAP);

/** Wait for the typeface before the intro, so the text doesn't swap fonts mid-fade. */
const FONT = '400 1em "Raleway Variable"';

/** Longest wait for the font before the intro plays anyway, in ms. */
const FONT_WAIT_MS = 1500;

const LINES = ['Come back when', 'the darkness', 'is gone…'];

/**
 * Logo top left, the message in the middle with a faint echo above it (its lines in
 * reverse, like a reflection), and the launch date at the bottom.
 *
 * Intro: the message lines rise in turn, then the echo and the date fade in.
 * Skipped when the visitor prefers reduced motion.
 */
export function Hero() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', (ctx) => {
        let active = true;
        // Hidden before the first paint, so the text never flashes in the fallback font.
        gsap.set('.message__line, .echo__line, .date, .brand', { autoAlpha: 0 });

        let timer = 0;
        const timeout = new Promise((resolve) => {
          timer = window.setTimeout(resolve, FONT_WAIT_MS);
        });

        Promise.race([document.fonts.load(FONT), timeout])
          .catch(() => undefined)
          .then(() => {
            if (!active) return;
            ctx.add(() => {
              gsap
                .timeline()
                .to('.brand', { autoAlpha: 1, duration: 0.8, ease: 'power2.out' })
                .fromTo(
                  '.message__line',
                  { y: 12, autoAlpha: 0 },
                  { y: 0, autoAlpha: 1, duration: 0.8, ease: 'power3.out', stagger: 0.18 },
                  0.2,
                )
                .fromTo(
                  '.echo__line',
                  { y: -8, autoAlpha: 0 },
                  { y: 0, autoAlpha: 1, duration: 1.2, ease: 'power2.out', stagger: 0.12 },
                  '-=0.3',
                )
                .to('.date', { autoAlpha: 1, duration: 1, ease: 'power2.out' }, '-=0.8');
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
    <div ref={root} className="hero">
      <header className="brand">
        <h1 className="brand__title">
          <img src={logo} alt="by sylvie" width="110" height="22" />
        </h1>
      </header>

      <div className="message">
        <div className="echo" aria-hidden="true">
          {[...LINES].reverse().map((line) => (
            <span key={line} className="echo__line">
              {line}
            </span>
          ))}
        </div>
        <p className="message__text">
          {LINES.map((line) => (
            <span key={line} className="message__line">
              {line}
            </span>
          ))}
        </p>
      </div>

      <p className="date">
        <time dateTime="2027-05">May 2027</time>
      </p>
    </div>
  );
}
