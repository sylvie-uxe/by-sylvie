function Copy({ decorative = false }: { decorative?: boolean }) {
  // The decorative copy uses plain divs so the page has a single h1.
  const Title = decorative ? 'div' : 'h1';
  const Line = decorative ? 'div' : 'p';
  return (
    <>
      <Title className="title">By Sylvie</Title>
      <Line className="subtitle">Lime’s trickling</Line>
      <Line className="subtitle">Come back when the darkness’s gone</Line>
    </>
  );
}

/**
 * The copy, rendered twice in the same place: a light layer (the real text)
 * and a dark layer clipped to the lime area, so letters turn dark exactly
 * where the lime has reached them.
 */
export function Hero() {
  return (
    <>
      <div className="hero hero--ink">
        <Copy />
        <p className="sr-only">The full site launches at the end of May 2027.</p>
      </div>
      <div className="hero hero--dark" aria-hidden="true">
        <Copy decorative />
      </div>
    </>
  );
}
