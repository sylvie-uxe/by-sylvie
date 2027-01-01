import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useRef, type Ref } from 'react';
import logo from '../assets/logo.svg';
import { fontReady } from '../lib/font';

gsap.registerPlugin(useGSAP);

const LINES = ['Time is ticking.', 'Lime is trickling.', 'Come back when the darkness is gone.'];

/**
 * Logo top left, the message in the middle, and the launch date at the bottom.
 *
 * The message is transparent here: ParticleField draws it as dots, using this text for the
 * layout, and screen readers and search engines read it.
 *
 * Intro: the logo fades in, the message gathers out of dots, then the date fades in. Skipped
 * when the visitor prefers reduced motion.
 */
export function Hero({ message }: { message: Ref<HTMLParagraphElement> }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', (ctx) => {
        let active = true;
        // Hidden before the first paint, so the text never flashes in the fallback font.
        gsap.set('.date, .brand', { autoAlpha: 0 });

        // Wait for the typeface, like the message does, so the whole intro stays in step.
        fontReady().then(() => {
          if (!active) return;
          ctx.add(() => {
            gsap
              .timeline()
              .to('.brand', { autoAlpha: 1, duration: 0.8, ease: 'power2.out' })
              .to('.date', { autoAlpha: 1, duration: 1, ease: 'power2.out' }, 1.15);
          });
        });

        return () => {
          active = false;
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
        <p ref={message} className="message__text">
          {LINES.map((line) => (
            <span key={line} className="message__line">
              {line}
            </span>
          ))}
        </p>
      </div>

      <p className="date">
        <time dateTime="2027-05">may 2027</time>
      </p>
    </div>
  );
}
