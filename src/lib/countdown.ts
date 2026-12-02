// Pure countdown math. Times are epoch milliseconds.
// Integer math (BigInt) keeps filledCount and cellDueAt exactly consistent,
// even with millions of cells over a six-month span.

export interface Countdown {
  start: number;
  end: number;
}

/** Share of the countdown elapsed at time t, from 0 to 1. */
export function progress(t: number, { start, end }: Countdown): number {
  if (end <= start) return 1;
  return Math.min(1, Math.max(0, (t - start) / (end - start)));
}

/** Number of lit cells at time t, out of `total`. */
export function filledCount(t: number, total: number, { start, end }: Countdown): number {
  if (total <= 0) return 0;
  if (t >= end || end <= start) return total;
  if (t <= start) return 0;
  const elapsed = BigInt(Math.floor(t - start));
  const duration = BigInt(end - start);
  return Number((elapsed * BigInt(total)) / duration);
}

/** The first millisecond at which cell `i` (1-based count) is lit: filledCount(cellDueAt(i)) >= i. */
export function cellDueAt(i: number, total: number, { start, end }: Countdown): number {
  if (i <= 0 || total <= 0) return start;
  if (i >= total) return end;
  const duration = BigInt(end - start);
  const n = BigInt(total);
  // ceil(i * duration / total)
  return start + Number((BigInt(i) * duration + n - 1n) / n);
}
