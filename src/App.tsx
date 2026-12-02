import { Hero } from './components/Hero';
import { PixelField } from './components/PixelField';

export function App() {
  return (
    <main className="stage">
      <PixelField />
      <Hero />
    </main>
  );
}
