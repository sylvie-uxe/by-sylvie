// The page's clock. Normally real time; URL parameters can move or speed it up for previews:
//   ?now=2027-03-15T12:00-04:00   start the clock at that instant (it keeps running from there)
//   ?speed=5000                   run time 5000x faster

export interface Clock {
  /** Current (possibly virtual) time, epoch ms. */
  now(): number;
  /** Real milliseconds to wait until the virtual time reaches t. */
  realDelayUntil(t: number): number;
}

export function createClock(search: string, realNow: () => number = Date.now): Clock {
  const params = new URLSearchParams(search);
  const pinned = Date.parse(params.get('now') ?? '');
  const speedParam = Number(params.get('speed'));
  const speed = Number.isFinite(speedParam) && speedParam > 0 ? speedParam : 1;

  const realStart = realNow();
  const virtualStart = Number.isFinite(pinned) ? pinned : realStart;

  return {
    now: () => virtualStart + (realNow() - realStart) * speed,
    realDelayUntil(t) {
      return (t - this.now()) / speed;
    },
  };
}
