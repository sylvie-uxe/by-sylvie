import { Hero } from './components/Hero';
import { ParticleField } from './components/ParticleField';

export function App() {
  return (
    <main className="stage">
      <ParticleField />
      <Hero />
    </main>
  );
}
