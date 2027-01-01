import { useRef, useState } from 'react';
import { Hero } from './components/Hero';
import { ParticleField } from './components/ParticleField';
import { useDaylight } from './hooks/useDaylight';
import { createClock } from './lib/clock';

export function App() {
  const message = useRef<HTMLParagraphElement>(null);
  const [clock] = useState(() => createClock(window.location.search));
  const bright = useDaylight(clock);
  return (
    <main className={bright ? 'stage stage--bright' : 'stage'}>
      <ParticleField message={message} clock={clock} bright={bright} />
      <Hero message={message} />
    </main>
  );
}
