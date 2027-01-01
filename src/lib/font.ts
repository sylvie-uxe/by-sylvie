/** The site's typeface, as used by the message. */
const FONT = '400 1em "Raleway Variable"';

/** Longest wait for the font before the intro plays anyway, in ms. */
const FONT_WAIT_MS = 1500;

/** Resolves once the typeface is ready, or after FONT_WAIT_MS. Never rejects. */
export function fontReady(): Promise<void> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, FONT_WAIT_MS);
    document.fonts
      .load(FONT)
      .catch(() => undefined)
      .then(() => {
        window.clearTimeout(timer);
        resolve();
      });
  });
}
